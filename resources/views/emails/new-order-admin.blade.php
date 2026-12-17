<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>New Order {{ $order->order_number }}</title>
</head>
<body style="margin:0;padding:0;background-color:#FFF8F5;font-family:'Segoe UI',Arial,sans-serif;color:#1A0A0E;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FFF8F5;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #f2dce2;">
          <tr>
            <td style="background-color:#1A0A0E;padding:28px 32px;text-align:center;">
              <p style="margin:0;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#FF8FA3;font-weight:700;">Le Souvenir Studio</p>
              <h1 style="margin:8px 0 0;font-family:Georgia,serif;font-size:26px;color:#ffffff;">New Order Received</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#FFF8F5;border:1px solid #f2dce2;border-radius:12px;padding:16px;margin-bottom:24px;">
                <tr>
                  <td style="font-size:14px;line-height:1.7;">
                    <strong>Order Number:</strong> <span style="color:#C9184A;font-weight:700;">{{ $order->order_number }}</span><br>
                    <strong>Total Amount:</strong> <span style="color:#C9184A;font-weight:700;">{{ number_format((float) $order->total, 2) }} EGP</span><br>
                    <strong>Payment Method:</strong> {{ strtoupper((string) $order->payment_method) }} ({{ str_replace('_', ' ', (string) $order->payment_status) }})
                  </td>
                </tr>
              </table>

              <h2 style="margin:0 0 10px;font-size:13px;text-transform:uppercase;letter-spacing:1.5px;color:#C9184A;">Customer &amp; Delivery</h2>
              <p style="margin:0 0 22px;font-size:14px;line-height:1.7;color:#3d242a;">
                <strong>Name:</strong> {{ $order->customer_name }}<br>
                @if($order->customer_phone)<strong>Phone:</strong> {{ $order->customer_phone }}<br>@endif
                @if($order->customer_secondary_phone)<strong>Secondary Phone:</strong> {{ $order->customer_secondary_phone }}<br>@endif
                @if($order->customer_email)<strong>Email:</strong> {{ $order->customer_email }}<br>@endif
                <strong>Address:</strong> {{ collect([$order->street_address, $order->district, $order->city, $order->governorate_name])->filter()->implode(', ') }}
                @if($order->notes)<br><strong>Notes:</strong> {{ $order->notes }}@endif
              </p>

              <h2 style="margin:0 0 10px;font-size:13px;text-transform:uppercase;letter-spacing:1.5px;color:#C9184A;">Order Items</h2>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin-bottom:20px;">
                @foreach($order->items as $item)
                  <tr>
                    <td style="padding:10px 0;border-bottom:1px solid #f4e6ea;font-size:14px;">
                      <strong>{{ $item->product_name }}</strong>
                      @if($item->scent_name)
                        <span style="color:#C9184A;font-size:12px;"> ({{ $item->scent_name }})</span>
                      @endif
                      <div style="font-size:12px;color:#7A5060;">Qty: {{ $item->quantity }} × {{ number_format((float) $item->unit_price, 2) }} EGP</div>
                    </td>
                    <td align="right" style="padding:10px 0;border-bottom:1px solid #f4e6ea;font-size:14px;font-weight:700;">
                      {{ number_format((float) $item->line_total, 2) }} EGP
                    </td>
                  </tr>
                @endforeach
              </table>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-size:14px;line-height:1.8;margin-bottom:26px;">
                <tr>
                  <td style="color:#7A5060;">Subtotal</td>
                  <td align="right">{{ number_format((float) $order->subtotal, 2) }} EGP</td>
                </tr>
                @if((float) $order->discount_amount > 0)
                  <tr>
                    <td style="color:#2E7D57;">Discount</td>
                    <td align="right" style="color:#2E7D57;">-{{ number_format((float) $order->discount_amount, 2) }} EGP</td>
                  </tr>
                @endif
                <tr>
                  <td style="color:#7A5060;">Shipping</td>
                  <td align="right">{{ (float) $order->shipping_cost > 0 ? number_format((float) $order->shipping_cost, 2) . ' EGP' : 'Free' }}</td>
                </tr>
                <tr>
                  <td style="padding-top:8px;border-top:1px solid #f2dce2;font-weight:700;font-size:16px;">Total</td>
                  <td align="right" style="padding-top:8px;border-top:1px solid #f2dce2;font-weight:700;font-size:16px;color:#C9184A;">{{ number_format((float) $order->total, 2) }} EGP</td>
                </tr>
              </table>

              <div style="text-align:center;">
                <a href="{{ url('/admin/orders') }}" style="display:inline-block;background-color:#C9184A;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:14px 28px;border-radius:999px;">
                  View Order in Admin Studio
                </a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
