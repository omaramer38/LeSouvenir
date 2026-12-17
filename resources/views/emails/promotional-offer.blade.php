<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{{ $emailSubject }}</title>
</head>
<body style="margin:0;padding:0;background-color:#FFF8F5;font-family:'Segoe UI',Arial,sans-serif;color:#1A0A0E;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FFF8F5;padding:36px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #f2dce2;">
          <tr>
            <td style="background-color:#1A0A0E;padding:34px 32px;text-align:center;">
              <p style="margin:0;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#FF8FA3;font-weight:700;">Le Souvenir</p>
              <h1 style="margin:10px 0 0;font-family:Georgia,serif;font-size:28px;line-height:1.25;color:#ffffff;">{{ $headline }}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              @if($customerName)
                <p style="margin:0 0 14px;font-size:15px;color:#3d242a;">Hi <strong>{{ $customerName }}</strong>,</p>
              @endif

              <div style="font-size:15px;line-height:1.8;color:#3d242a;white-space:pre-line;">{{ $bodyText }}</div>

              @if($couponCode)
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:26px 0;background:#FFF0EC;border:2px dashed #C9184A;border-radius:14px;">
                  <tr>
                    <td style="padding:18px;text-align:center;">
                      <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#7A5060;">Use Promo Code at Checkout</p>
                      <p style="margin:0;font-size:24px;font-weight:800;letter-spacing:3px;color:#C9184A;">{{ strtoupper($couponCode) }}</p>
                    </td>
                  </tr>
                </table>
              @endif

              <div style="margin-top:28px;text-align:center;">
                <a href="{{ url('/shop') }}" style="display:inline-block;background-color:#C9184A;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:15px 34px;border-radius:999px;">
                  {{ $ctaText }}
                </a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background:#FFF8F5;padding:20px 32px;text-align:center;border-top:1px solid #f2dce2;font-size:12px;color:#7A5060;">
              Le Souvenir — Scented moments, made to be remembered.<br>
              <a href="{{ url('/') }}" style="color:#C9184A;text-decoration:none;">Visit Store</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
