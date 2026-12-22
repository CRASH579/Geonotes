import {QRCodeSVG} from 'qrcode.react'

// The entire QR is generated in the browser. The URL goes only to the scanner.
export function PhoneCode({url,label}:{url:string,label:string}){
  return <div className="phone-code">
    <QRCodeSVG value={url} title={label} role="img" aria-label={label}
      size={240} level="M" marginSize={4} bgColor="#fff" fgColor="#10101d"/>
  </div>
}
